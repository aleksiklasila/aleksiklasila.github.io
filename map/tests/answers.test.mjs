import assert from 'node:assert/strict';
import test from 'node:test';
import { createAnswers, wordsFor, examplesFor, questionsNow, readQuestion, ridesFor } from '../js/answers.js';

const TUESDAY = 2;
const ask = (text) => readQuestion(text, TUESDAY);

test('a topic, with or without a day, in Finnish and English', () => {
  for (const [text, topic, day] of [['weather', 'weather', null], ['Weather tomorrow', 'weather', 1], ['sää huomenna', 'weather', 1], ['will it rain on Friday', 'rain', 3], ['sataako lauantaina', 'rain', 4], ['tuuli tänään', 'wind', 0],
    ['sähkön hinta', 'price', null], ['electricity price', 'price', null], ['northern lights', 'aurora', null], ['What’s on today', 'events', 0], ['milloin auringonlasku', 'sun', null], ['ylihuomenna sää', 'weather', 2]]) assert.deepEqual(ask(text), { topic, day }, text);
});

test('the day may be half typed, but only as the last of several words', () => {
  assert.deepEqual(ask('weather tom'), { topic: 'weather', day: 1 });
  assert.equal(ask('tom'), null);
});

test('buses by number and by where they go', () => {
  assert.deepEqual(ask('bussi 21'), { topic: 'ride', mode: 'Bus', line: '21', to: null });
  assert.deepEqual(ask('next train'), { topic: 'ride', mode: 'Train', line: null, to: null });
  assert.deepEqual(ask('bus to Kaukovainio'), { topic: 'ride', mode: 'Bus', line: null, to: 'kaukovainio' });
  const at = (line, to, more) => ({ mode: 'Bus', line, to, time: 1000000, ...more });
  const list = [at('21', 'Kaukovainio'), at('8', 'Keskusta'), at('21A', 'Kaukovainio'), at('21', 'Gone', { time: 0 }), at('21', 'Cancelled', { cancelled: true })];
  assert.deepEqual(ridesFor(list, ask('bus 21'), 1000000).map((d) => d.to), ['Kaukovainio']);
  assert.equal(ridesFor(list, ask('bus kaukovainio'), 1000000).length, 2);
  const train = [{ mode: 'Train', line: 'IC 28', to: 'Helsinki', time: 1000000 }];
  assert.equal(ridesFor(train, ask('juna Helsinkiin'), 1000000).length, 1);
  const stations = [at('K', 'Kerava', { distance: 8500 }), at('A', 'Leppävaara', { distance: 440, time: 1200000 })];
  assert.deepEqual(ridesFor(stations, { mode: 'Bus' }, 1000000).map((d) => d.line), ['A']);
  const trip = [at('21', 'Kaukovainio', { id: 'x', distance: 900 }), at('21', 'Kaukovainio', { id: 'x', distance: 300, time: 1100000 })];
  assert.deepEqual(ridesFor(trip, ask('bus 21'), 1000000).map((d) => d.distance), [300]);
  assert.equal(ridesFor(list, ask('train'), 1000000).length, 0);
});

test('services, one kind of them, and open ones', () => {
  assert.deepEqual(ask('open shop'), { topic: 'place', category: 'grocery', kind: null, open: true });
  assert.deepEqual(ask('apteekki auki'), { topic: 'place', category: 'health', kind: 'Pharmacy', open: true });
  assert.deepEqual(ask('nearest coffee'), { topic: 'place', category: 'food', kind: 'Café', open: false });
  assert.deepEqual(ask('bensa'), { topic: 'place', category: 'fuel', kind: null, open: false });
});

test('names of places and features are left to the search', () => {
  for (const text of ['Rovaniemi', 'Aurinkokatu', 'sunset beach', 'Bus station Helsinki tomorrow', 'swimming', 'winter sports', 'open', 'now', '', 'Kauppatori 3']) assert.equal(ask(text), null, text);
});

test('food and fuel by what a place has', () => {
  const read = (text) => { const { offer, ...more } = readQuestion(text, 3) || {}; return [offer?.label, more.category, more.kind, more.open]; };
  assert.deepEqual(read('pizza'), ['Pizza', 'food', null, false]);
  assert.deepEqual(read('pizza auki'), ['Pizza', 'food', null, true]);
  assert.deepEqual(read('vegaaninen ravintola'), ['Vegan food', 'food', 'Restaurant', false]);
  assert.deepEqual(read('gluten free food'), ['Gluten-free food', 'food', null, false]);
  assert.deepEqual(read('jäätelö'), ['Ice cream', 'food', null, false]);
  assert.deepEqual(read('biokaasu'), ['Biogas', 'fuel', null, false]);
  assert.equal(readQuestion('pizza apteekki', 3), null);
  assert.equal(readQuestion('pizza hut', 3), null); // a name
  assert.equal(readQuestion('kahvila', 3).offer, undefined);
});

test('events by kind, day, evening and weekend, in Finnish and English', () => {
  for (const [text, expected] of [
    ['konsertti tänään', { day: 0, kind: 'music' }], ['concert saturday', { day: 4, kind: 'music' }], ['konsertit viikonloppuna', { day: null, weekend: true, kind: 'music' }], ['events tonight', { day: 0, evening: true }],
    ['mitä tehdä tänään', { day: 0 }], ['things to do this weekend', { day: null, weekend: true }], ['ralli', { day: null, kind: 'motor' }], ['friday evening', { day: 3, evening: true }], ['lapsille viikonl', { day: null, weekend: true, kind: 'kids' }],
    ['markkinat lauantaina', { day: 4, kind: 'market' }], ['urheilua huomenna', { day: 1, kind: 'sport' }], ['tapahtumat', { day: null }],
  ]) assert.deepEqual(ask(text), { topic: 'events', ...expected }, text);
  // Places by those names, and questions about something else.
  for (const text of ['markkinat', 'kirppis', 'lapset', 'urheilu', 'today', 'do', 'sää viikonloppuna', 'teatteri Tampere', 'apteekki auki viikonloppuna Tampere']) assert.notEqual(ask(text)?.topic, 'events', text);
});

test('the weather by the time of day, the weekend, the week and in another town', () => {
  for (const [text, expected] of [
    ['sää viikonloppuna', { topic: 'weather', day: null, weekend: true }], ['weather tonight', { topic: 'weather', day: null, part: 'evening' }], ['sataako huomenna illalla', { topic: 'rain', day: 1, part: 'evening' }],
    ['sää huomenaamulla', { topic: 'weather', day: 1, part: 'morning' }], ['tuuli ensi yönä', { topic: 'wind', day: null, part: 'night' }], ['weather next week', { topic: 'weather', day: null, week: true }],
    ['sää Rovaniemellä huomenna', { topic: 'weather', day: 1, where: 'rovaniemella' }], ['snow', { topic: 'snow', day: null }], ['snow tomorrow', { topic: 'rain', day: 1 }], ['sunset this weekend', { topic: 'sun', day: 4 }],
  ]) assert.deepEqual(ask(text), expected, text);
  for (const text of ['bus tonight', 'yö', 'morning', 'apteekki viikolla']) assert.equal(ask(text), null, text);
});

test('places that are open on another day or part of it', () => {
  for (const [text, expected] of [
    ['apteekki auki sunnuntaina', { category: 'health', kind: 'Pharmacy', open: true, day: 5 }], ['kahvila illalla', { category: 'food', kind: 'Café', open: false, day: null, part: 'evening' }],
    ['kahvila auki viikonloppuna', { category: 'food', kind: 'Café', open: true, day: null, weekend: true }], ['yöapteekki', { category: 'health', kind: 'Pharmacy', open: false, day: null, part: 'night' }],
    ['kauppa auki huomenaamulla', { category: 'grocery', kind: null, open: true, day: 1, part: 'morning' }],
  ]) assert.deepEqual(ask(text), { topic: 'place', ...expected }, text);
});

test('museums, theatres and Alko', () => {
  for (const [text, expected] of [['alko auki', { category: 'alcohol', kind: null, open: true }], ['museo auki lauantaina', { category: 'culture', kind: 'Museum', open: true, day: 4 }], ['teatteri', { category: 'culture', kind: 'Theatre', open: false }], ['kierrätys', { category: 'recycling', kind: null, open: false }]])
    assert.deepEqual(ask(text), { topic: 'place', ...expected }, text);
  assert.equal(ask('teatteri lauantaina').topic, 'events');
});

test('places in another town', () => {
  for (const [text, expected] of [
    ['apteekki Rovaniemi', { category: 'health', kind: 'Pharmacy', open: false, where: 'rovaniemi' }], ['Kempeleen alko auki huomenna', { category: 'alcohol', kind: null, open: true, day: 1, where: 'kempeleen' }],
    ['pizza Tampereella', { category: 'food', kind: null, open: false, where: 'tampereella' }], ['open pharmacy in New York', { category: 'health', kind: 'Pharmacy', open: true, where: 'new york' }],
    ['uimaranta Kuopio', { category: 'swim', kind: null, open: false, where: 'kuopio' }], ['laavut rovaniemellä', { category: 'shelter', kind: null, open: false, where: 'rovaniemella' }],
  ]) { const { offer, ...said } = ask(text); assert.deepEqual(said, { topic: 'place', ...expected }, text); }
  assert.equal(ask('pizza apteekki'), null);
});

test('events in another town', () => {
  for (const [text, expected] of [['konsertti Tampere viikonloppuna', { day: null, weekend: true, kind: 'music', where: 'tampere' }], ['tapahtumat Rovaniemellä', { day: null, where: 'rovaniemella' }], ['events in Turku tomorrow', { day: 1, where: 'turku' }], ['teatteri lauantaina Helsinki', { day: 4, kind: 'stage', where: 'helsinki' }]])
    assert.deepEqual(ask(text), { topic: 'events', ...expected }, text);
});

test('a part of an outdoor kind by its own word', () => {
  for (const [text, label, category, where] of [['frisbeegolf Kempele', 'Disc golf', 'sport', 'kempele'], ['luistelu', 'Ice skating', 'ski'], ['latu Levi', 'Cross-country skiing', 'ski', 'levi'], ['näkötorni', 'Tower', 'view']]) {
    const said = ask(text);
    assert.deepEqual([said.topic, said.offer.label, said.category, said.where], ['place', label, category, where], text);
  }
  assert.ok(ask('luistelu').offer.only.test('Rink') && !ask('luistelu').offer.only.test('Skateboarding/roller-blading rink'));
});

test('every example is a question that is understood', () => {
  const oulu = { lat: 65.0125, lon: 25.472 };
  const paris = { lat: 48.8566, lon: 2.3522 };
  for (const list of Object.values(examplesFor(oulu, 5000))) for (const text of list) assert.ok(readQuestion(text, 3), text);
  for (let hour = 0; hour < 24 * 7; hour++) for (const text of questionsNow(oulu, 5000, Date.UTC(2026, 11, 28, hour))) assert.ok(readQuestion(text, 3, new Date(Date.UTC(2026, 11, 28, hour))), text);
  assert.ok(examplesFor(oulu, 5000)['Right now'].includes('Train to Helsinki'));
  assert.equal(examplesFor(paris, 5000)['What’s on'], undefined);
  assert.ok(!questionsNow(paris, 5000, Date.UTC(2026, 11, 28, 9)).some((text) => /on today/.test(text)));
});

test('indoor sports, apart from what is outside', () => {
  const place = (text) => { const { category, kind, offer } = ask(text) || {}; return `${category} ${offer?.label || kind}`; };
  assert.deepEqual(['uimahalli auki huomenna', 'swimming pool', 'kuntosali', 'ulkokuntosali', 'jäähalli', 'luistelu', 'sauna', 'keilahalli Kuopio'].map(place),
    ['indoor Swimming hall', 'indoor Swimming hall', 'indoor Gym', 'sport Outdoor gym', 'indoor Ice hall', 'ski Ice skating', 'indoor Sauna', 'indoor Bowling alley']);
  for (const text of ['swimming', 'water', 'park']) assert.notEqual(ask(text)?.category, 'indoor', text);
  assert.ok(!wordsFor({ category: 'indoor', kind: 'Gym' }).includes('uimahalli') && wordsFor({ category: 'indoor', kind: 'Gym' }).includes('kuntosali'));
  assert.ok(!wordsFor({ category: 'health', kind: 'Dentist' }).split(' ').includes('apteekki'));
});

test('a place outside at another time', () => {
  assert.deepEqual(['laavu huomenna', 'uimaranta auki', 'leikkipuisto sunnuntaina', 'laavu', 'beach', 'camp site'].map((text) => ask(text) && [ask(text).category, ask(text).day ?? null]), [['shelter', 1], ['swim', null], ['play', ask('leikkipuisto sunnuntaina').day], ['shelter', null], ['swim', null], ['camp', null]]);
  const center = { lat: 65, lon: 25.5 };
  const spot = (north, more) => ({ id: String(north), lat: 65 + north / 200, lon: 25.5, category: 'shelter', kind: 'Lean-to shelter', name: 'S'.repeat(north), facts: [], hours: '', ...more });
  const places = [spot(1, { hours: 'Mo-Su off' }), spot(2), spot(3, { hours: '24/7' }), spot(4), spot(5)];
  const asked = [];
  const app = { center, radius: 5000, localOffset: () => 0, sources: { places: { state: 'ready', data: {} }, services: { state: 'ready', data: {} }, forecast: { state: 'ready', data: {} } }, allPlaces: () => places, officialCharging: () => false, kindHere: () => null };
  const answer = createAnswers(app, { weatherOf: (question) => { asked.push(question); return [{ title: 'Weather tomorrow', text: 'dry' }]; }, sun: () => ({ text: 'It does not rise' }) });
  const { rows, needs } = answer('laavu huomenna');
  assert.deepEqual(rows.map(({ text }) => text), ['SS', 'SSS', 'SSSS', 'More in the Places tab', 'dry'], 'without the one that is closed, but with those that tell no hours');
  assert.equal(rows.at(-1).note, 'Sun it does not rise');
  assert.deepEqual([needs, asked[0].day], [['places', 'forecast'], 1]);
  assert.deepEqual(answer('laavu').rows.map(({ text, all }) => [text, all]).slice(3), [['All 5 in the Places tab', 'shelter']]);
  delete places[1].kind;
  assert.match(answer('laavu huomenna').rows[0].title, /^Shelter or hut, /, 'what has no kind is called by its group');
  app.sources.forecast = { state: 'error' };
  assert.equal(answer('laavu huomenna').rows.length, 4, 'the places do not wait for a forecast that failed');
  places.length = 0;
  for (const text of ['laavu huomenna', 'laavu']) assert.equal(answer(text).rows[0].note, 'Looking further away…', text);
});
