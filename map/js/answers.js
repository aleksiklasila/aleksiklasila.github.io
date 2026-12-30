// Direct answers in the search box: "weather tomorrow", "bussi 21", "apteekki auki", "sähkön hinta".
import { EXAMPLES, PLACE_CATEGORIES, PLACE_WORDS, placeKind } from './config.js';
import { hasSource } from './coverage.js';
import { DAY_PARTS, OFFERS, apartPlaces, hasOffer, stateNow, stateOn, stateOnDay } from './facts.js';
import { comingHoliday, readHoliday } from './holidays.js';
import { inFinland, direction, distance, formatDistance, formatReach, within } from './util.js';

import { FAR, SERVICES, isService } from './services.js';

const plain = (text) => String(text).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const split = (text) => plain(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const wordsOf = (groups) => new Map(Object.entries(groups).flatMap(([key, words]) => words.split(' ').map((word) => [word, key])));

const TOPICS = wordsOf({
  weather: 'weather saa forecast ennuste saaennuste temperature lampotila cold warm kylma lammin pakkanen pakkasta',
  rain: 'rain raining sade sataa sataako umbrella sateenvarjo snowing',
  wind: 'wind windy tuuli tuulee tuuleeko',
  sun: 'sunset sunrise sun auringonlasku auringonnousu aurinko daylight pimea dark',
  price: 'electricity sahko sahkon porssisahko porssisahkon',
  aurora: 'aurora auroras revontulet revontulia northern',
  snow: 'snow lumi lunta lumitilanne',
  alerts: 'warnings warning alerts varoitukset varoitus varoituksia',
  events: 'events happenings tapahtumat tapahtuma tapahtumia menovinkit',
  roads: 'roads road ajokeli keli slippery liukasta',
});
const MODES = wordsOf({ Bus: 'bus buses bussi bussit bussilla linjaauto', Train: 'train trains juna junat junalla', Tram: 'tram trams ratikka raitiovaunu', Metro: 'metro subway', Any: 'departures lahdot' });
/** Kinds of event, see KINDS in js/happenings.js. */
const EVENT_KINDS = wordsOf({
  music: 'concert concerts gig gigs konsertti konsertit konsertteja keikka keikat keikkoja', festival: 'festival festivals festivaali festivaalit festivaaleja festari festarit',
  stage: 'theatre theater teatteri teatteria exhibition exhibitions nayttely nayttelyt', sport: 'match matches game games ottelu ottelut otteluita matsi matsit sports urheilu urheilua',
  motor: 'rally rallies ralli rallit rallia ralleja rallicross jokkis drifting motorsport moottoriurheilu', market: 'market markets markkinat markkinoita joulumarkkinat tori kirppis kirpputori fair', kids: 'lapsille lapset lasten children kids',
});
// Alone these ask for a place just as well.
const BROAD = new Set('sports urheilu urheilua lapset lasten children kids fair'.split(' '));
const EVENT_ASKS = new Set('event things do tehda tekemista menoa menot happening going'.split(' '));
const EVENING = new Set('tonight evening illalla iltana ilta'.split(' '));
/** Times of day, see DAY_PARTS in js/facts.js. */
const PARTS = wordsOf({ morning: 'morning aamu aamulla aamuna', afternoon: 'afternoon iltapaiva iltapaivalla', evening: [...EVENING].join(' '), night: 'night yo yolla yona overnight 24h yoapteekki' });
const WEEK = new Set('week viikko viikon viikolla viikoksi'.split(' '));
const HOURLY = ['weather', 'rain', 'wind']; // what the forecast tells for any hour and any town
const WEEKENDS = ['weekend', 'viikonloppuna', 'viikonloppu'];
// Words that only hold a question together.
const FILLER = new Set('conditions driving the is it will a at for in on of to what when how much now nyt here taalla nearest closest lahin next seuraava milloin mika mita onko tuleeko paljonko price prices hinta hinnat lights there be going linja line this tana ensi'.split(' '));
const OPEN = new Set(['open', 'auki', 'avoinna']);
const DAYS = wordsOf({ 0: 'today tanaan', 1: 'tomorrow huomenna', 2: 'ylihuomenna' });
const WEEKDAYS = ['sunday sunnuntai', 'monday maanantai', 'tuesday tiistai', 'wednesday keskiviikko', 'thursday torstai', 'friday perjantai', 'saturday lauantai'].map((names) => names.split(' '));
/** One kind out of a group of services, by its Finnish or everyday name. The English names are in PLACE_CATEGORIES. */
const KIND_NAMES = { uimahalli: 'Swimming hall', uimahallit: 'Swimming hall', kuntosali: 'Gym', kuntosalit: 'Gym', keilahalli: 'Bowling alley', keilaus: 'Bowling alley', bowling: 'Bowling alley', jaahalli: 'Ice hall', saunat: 'Sauna', kylpyla: 'Spa', kiipeily: 'Climbing hall', kiipeilyhalli: 'Climbing hall', boulder: 'Climbing hall', boulderointi: 'Climbing hall', climbing: 'Climbing hall', vesipuisto: 'Water park', waterpark: 'Water park', apteekki: 'Pharmacy', hammaslaakari: 'Dentist', sairaala: 'Hospital', laakari: 'Doctor', terveysasema: 'Clinic', kahvila: 'Café', coffee: 'Café', ravintola: 'Restaurant', pikaruoka: 'Fast food', leipomo: 'Bakery', kioski: 'Kiosk', supermarket: 'Supermarket', hotelli: 'Hotel', koulu: 'School', museo: 'Museum', museot: 'Museum', galleria: 'Art gallery', teatteri: 'Theatre', theater: 'Theatre', elokuvat: 'Cinema', elokuvateatteri: 'Cinema', leffa: 'Cinema', leffateatteri: 'Cinema', movies: 'Cinema', elaintarha: 'Zoo', huvipuisto: 'Amusement park', baari: 'Bar', paivakoti: 'Daycare' };

/** Days from today, or null when the word is no day. `today` is a weekday, 0 = Sunday. The last word may still be half typed. */
function dayOf(word, today, unfinished) {
  const known = DAYS.get(word) ?? (unfinished && word.length > 2 ? [...DAYS].find(([name]) => name.startsWith(word))?.[1] : undefined);
  if (known !== undefined) return Number(known);
  const far = /^in(\d+)days$/.exec(word); // what readHoliday() makes of a name
  if (far) return Number(far[1]);
  if (word.length < 3) return null;
  // "Monday", "mon", "maanantaina".
  const weekday = WEEKDAYS.findIndex(([english, finnish]) => word === english || word === english.slice(0, 3) || word === finnish || word === `${finnish}na`);
  return weekday < 0 ? null : (weekday - today + 7) % 7;
}

const OFFER_NAMES = new Map(OFFERS.flatMap((offer) => offer.names.map((name) => [name, offer])));
/** Two words for one kind, which on their own mean something else. */
const PHRASES = { 'swimming hall': 'Swimming hall', 'swimming halls': 'Swimming hall', 'swimming pool': 'Swimming hall', 'indoor pool': 'Swimming hall', 'ice hall': 'Ice hall', 'climbing hall': 'Climbing hall', 'climbing gym': 'Climbing hall', 'water park': 'Water park', 'ice rink': 'Ice rink', 'bowling alley': 'Bowling alley', 'sports hall': 'Sports hall', 'sports centre': 'Sports centre', 'fitness centre': 'Gym' };
const kindsOf = (category) => [...Object.values(PLACE_CATEGORIES[category].service).flatMap(Object.values), ...(PLACE_CATEGORIES[category].kinds || [])];
const ownWords = new Map();
/** The words that find a place by its kind: those of its group without the ones for another kind, or "uimahalli" would find a gym. */
export function wordsFor({ category, kind }) {
  if (!PLACE_CATEGORIES[category].service || !kind) return PLACE_WORDS[category];
  const key = `${category}/${kind}`;
  if (!ownWords.has(key)) {
    const others = kindsOf(category).filter((one) => one !== kind).map(plain);
    ownWords.set(key, (PLACE_WORDS[category] || '').split(' ').filter((word) => !(KIND_NAMES[plain(word)] && KIND_NAMES[plain(word)] !== kind) && !others.includes(plain(word))).join(' '));
  }
  return ownWords.get(key);
}
/** The group of services and the kind in it that all the words fit, or null. offer: one of OFFERS, when that was asked for. */
function serviceOf(words) {
  if (!words.length) return null;
  const phrase = PHRASES[words.join(' ')];
  if (phrase) return { category: 'indoor', kind: phrase };
  const offer = OFFER_NAMES.get(words.find((word) => OFFER_NAMES.has(word)));
  if (offer) {
    const others = words.filter((word) => !OFFER_NAMES.has(word) && !['food', 'ruoka', 'ruokaa', 'free'].includes(word));
    const more = others.length ? serviceOf(others) : { kind: null, category: offer.category };
    return words.filter((word) => OFFER_NAMES.has(word)).length === 1 && more?.category === offer.category ? { ...more, offer } : null;
  }
  // "Swimming" and "park" are not about halls, so those have only their own words.
  const names = (key) => new Set(split([PLACE_WORDS[key], ...(PLACE_CATEGORIES[key].kinds ? [] : [PLACE_CATEGORIES[key].label, ...Object.values(PLACE_CATEGORIES[key].service).flatMap(Object.values)])].join(' ')));
  // The everyday words first: "shop" is a food shop, although second-hand shops have the word in their name.
  const category = SERVICES.find((key) => words.every((word) => split(PLACE_WORDS[key] || '').includes(word))) || SERVICES.find((key) => { const all = names(key); return words.every((word) => all.has(word)); });
  if (!category) return null;
  const kinds = kindsOf(category);
  const kind = words.map((word) => (kinds.includes(KIND_NAMES[word]) ? KIND_NAMES[word] : kinds.find((name) => plain(name) === word))).find(Boolean) || null;
  return { category, kind };
}

const OUTDOORS = Object.keys(PLACE_CATEGORIES).filter((key) => !PLACE_CATEGORIES[key].service);
/** Words for a part of an outdoor kind: [words, what it is called, the kinds that are meant, the group, the section of the Places tab that knows more]. */
const PARTS_OF = [
  ['frisbee frisbeegolf frisbeegolfrata discgolf', 'Disc golf', /disc golf/i, 'sport'], ['tennis tenniskentta', 'Tennis', /tennis/i, 'sport'], ['padel', 'Padel', /padel/i, 'sport'], ['koripallo koripallokentta basketball', 'Basketball', /basketball/i, 'sport'],
  ['beachvolley rantalentis rantalentopallo volleyball', 'Beach volleyball', /volleyball/i, 'sport'], ['skeitti skeittipuisto skatepark skateboarding', 'Skateboarding', /skateboard/i, 'sport'], ['ulkokuntosali ulkokunto workout', 'Outdoor gym', /workout/i, 'sport'], ['jalkapallo jalkapallokentta football', 'Football', /ball field|football/i, 'sport'],
  ['laskettelu laskettelukeskus rinne downhill slopes', 'Downhill skiing', /downhill/i, 'ski'], ['hiihto latu ladut hiihtokeskus', 'Cross-country skiing', /cross-country/i, 'ski', 'sports'], ['pulkkamaki pulkkailu sledding', 'Sledding hill', /sledding/i, 'ski'],
  ['luistelu luistelurata luistelukentta luistin kaukalo jaakentta skating rink', 'Ice skating', /ice-skating|speed-skating|^rink/i, 'ski'],
  ['nakotorni nakotornit lintutorni lintutornit torni tower towers', 'Tower', /tower|torni/i, 'view'], ['avanto avantouinti talviuinti', 'Winter swimming', /winter swimming/i, 'swim'], ['autiotupa autiotuvat hut huts', 'Hut', /hut|lodge/i, 'shelter'],
].map(([names, label, only, category, section]) => ({ names: names.split(' '), label, only, category, section }));
/** Where nobody closes a door: without hours these can be used at any time, and the weather and the light matter. */
const isOutside = (category) => category === 'play' || OUTDOORS.includes(category);
/** What is over in a minute, whatever the weather. */
const BRIEF = ['toilet', 'parking', 'bike', 'info', 'water'];
const partOf = (word) => PARTS_OF.find(({ names }) => names.includes(word));

/** The outdoor kind that all the words fit, or null. */
function outdoorOf(words) {
  const part = words.length === 1 && partOf(words[0]);
  if (part) return { category: part.category, kind: null, offer: part };
  const category = OUTDOORS.find((key) => { const all = split(`${PLACE_WORDS[key] || ''} ${PLACE_CATEGORIES[key].label} ${PLACE_CATEGORIES[key].one}`); return words.every((word) => word !== 'and' && word !== 'or' && all.includes(word)); });
  return category ? { category, kind: null } : null;
}

/** Words that say too little without another: they are about an activity, or in the names of many kinds. */
const VAGUE = new Set('swimming skiing hiking cycling photography outdoor outdoors winter sports sport nature area areas site sites spot spots field fields ground point points information info model aircraft rental repair bike water'.split(' '));
const saysEnough = (words) => words.some((word) => !VAGUE.has(word));

/** "apteekki rovaniemi", "helsinki airport hotel": the words that are left may be a town. */
function serviceElsewhere(words) {
  for (let n = words.length - 1; n > 0; n--) {
    for (const [some, others] of [[words.slice(0, n), words.slice(n)], [words.slice(-n), words.slice(0, -n)]]) {
      const where = others.join(' ');
      const service = /^\p{L}{2}/u.test(where) && !others.some((word) => serviceOf([word]) || outdoorOf([word])) && (serviceOf(some) || outdoorOf(some));
      if (service) return { ...service, where };
    }
  }
  return null;
}

/** The last word may still be half typed. */
const isWeekend = (word, i, last) => WEEKENDS.some((name) => name === word || (i === last && i > 0 && word.length > 3 && name.startsWith(word)));
/** "konsertti tänään", "events tonight", "what to do this weekend", or null when a word has nothing to do with events. away: the other words may be a town. */
function readEvents(all, today, last, away = false) {
  let [day, kind, asked] = [null, null, false];
  const where = [];
  const more = {};
  for (const [i, word] of all.entries()) {
    const said = dayOf(word, today, i === last && i > 0);
    if (said !== null) day = said;
    else if (isWeekend(word, i, last)) more.weekend = true;
    else if (EVENING.has(word)) more.evening = true;
    else if (!kind && EVENT_KINDS.has(word)) kind = word;
    else if (TOPICS.get(word) === 'events' || (EVENT_ASKS.has(word) && all.length > 1)) asked = true;
    else if (FILLER.has(word) || ['near', 'me'].includes(word)) continue;
    else if (away) where.push(word);
    else return null;
  }
  const when = day !== null || more.weekend || more.evening;
  if (!(asked || kind || (!away && (more.weekend || more.evening)))) return null;
  if (away && (!/^\p{L}{2}/u.test(where[0]) || (!asked && serviceOf(where)))) return null;
  // "market" and "theatre" are places too, and without a day those are more likely meant.
  if (kind && !when && !asked && (BROAD.has(kind) || serviceOf([kind]))) return null;
  if (kind) more.kind = EVENT_KINDS.get(kind);
  return { topic: 'events', day: day ?? (more.evening && !more.weekend ? 0 : null), ...more, ...(away && { where: where.join(' ') }) };
}

/**
 * What somebody wants to know, or null when it is no such question.
 * For places: day, part and weekend are about when they are open.
 * where: a town, for the weather, places and events.
 * {topic, day} day: days from today, or null · for the weather also with part (of the day), weekend, week, where: a town · events also with weekend, evening, kind · {topic: 'ride', mode, line, to} · {topic: 'place', category, kind, open}
 * date: the local one, see js/holidays.js; with it, holidays are days too, and holiday tells that it is a public one.
 */
export function readQuestion(text, today = new Date().getDay(), date = null) {
  const named = date && readHoliday(text, date);
  if (named) { const question = readQuestion(named.text, today); return question && { ...question, ...(named.isPublic && { holiday: true }) }; }
  if (/^what.?s on\b/i.test(text.trim())) text = text.replace(/^\s*what.?s on/i, 'events');
  const all = split(text);
  if (!all.length || all.length > 7) return null;
  const last = /\s$/.test(text) ? -1 : all.length - 1;
  const events = readEvents(all, today, last);
  if (events) return events;
  let [day, topic, mode, open] = [null, null, null, false];
  const rest = [];
  const more = {};
  all.forEach((word, i) => {
    const said = dayOf(word, today, i === last && i > 0);
    const together = word.match(/^huomen(aamulla|illalla)$/);
    if (said !== null) day = said;
    else if (together) { day = 1; more.part = PARTS.get(together[1]); }
    else if (PARTS.has(word)) { more.part = PARTS.get(word); if (word === 'yoapteekki') rest.push('apteekki'); }
    else if (WEEK.has(word)) more.week = true;
    else if (isWeekend(word, i, last)) more.weekend = true;
    else if (!topic && !mode && TOPICS.has(word)) topic = TOPICS.get(word);
    else if (!topic && !mode && MODES.has(word)) mode = MODES.get(word);
    else if (OPEN.has(word)) open = true;
    else if (!FILLER.has(word) && !TOPICS.has(word)) rest.push(word);
  });
  const when = day !== null || Object.keys(more).length > 0;
  if (topic === 'events') return readEvents(all, today, last, true);
  if (topic === 'snow' && when) topic = 'rain'; // how much there will be is not known, but when it falls is
  if (HOURLY.includes(topic) && !open) return rest.length > 3 ? null : { topic, day, ...more, ...(rest.length && { where: rest.join(' ') }) };
  // Prices, the sun and the roads are told by day.
  if (topic) return rest.length || open ? null : { topic, day: day ?? (more.weekend ? (today === 0 ? 0 : 6 - today) : null) };
  if (mode) {
    if (day || open || when) return null;
    const line = rest.length === 1 && /^\d+\p{L}?$|^\p{L}$/u.test(rest[0]) ? rest[0] : null;
    return { topic: 'ride', mode: mode === 'Any' ? null : mode, line, to: line ? null : rest.join(' ') || null };
  }
  if (more.week) return null;
  const service = serviceOf(rest);
  const happening = !service && !open && readEvents(all, today, last, true);
  if (happening) return happening;
  const place = service || (rest.length > 0 && (when || open || saysEnough(rest)) && outdoorOf(rest)) || serviceElsewhere(rest);
  return place && { topic: 'place', ...place, open, ...(when && { day, ...more }) };
}

/** "ouluun", "tampereelle", "joensuuhun": the name without the Finnish ending for where to. A long name may lose a vowel more: "rovaniemelle". */
const STEMS = [(word) => word.replace(/([aeiouy])\1n$/, '$1').replace(/([aeiouy])h\1n$/, '$1').replace(/([aeiouy])?lle$/, '$1'), (word) => word.replace(/([aeiouy])\1n$|[aeiouy]lle$/, '')];
/** Whether that is where somebody wants to go. */
function goesTo(name, to) {
  const said = `${plain(name || '')}${/^Airport/.test(name) ? ' lentokentta' : ''}`;
  return said.includes(to) || (to.length > 4 && said.includes(STEMS[0](to))) || (to.length > 6 && said.includes(STEMS[1](to)));
}
/** The stop somebody asked for: a station on the way, or null when only the last one is known. */
const callAt = (d, to) => (to && d.calls?.find((call) => !call.cancelled && goesTo(call.name, to))) || null;

/** The departures that fit, of those still to come, each trip once: from the stop nearest to the centre. */
export function ridesFor(list, { mode, line, to }, now = Date.now()) {
  // One that leaves before anybody could drive there is no use either.
  const reachable = (d) => d.time > now - 60000 + (Math.max(0, (d.distance ?? 0) - 2000) / 20) * 1000;
  const fit = list.filter((d) => !d.cancelled && reachable(d) && (!mode || d.mode === mode || (mode === 'Metro' && d.mode === 'Underground'))
  && (!line || plain(d.line) === line || d.number === line) && (!to || (d.calls ? callAt(d, to) : goesTo(d.to, to))));
  const nearest = new Map();
  for (const d of fit) {
    const other = d.id && nearest.get(d.id);
    if (!other || d.distance < other.distance) nearest.set(d.id || d, d);
  }
  // A train in a minute is no use from the other side of the city: only the stops about as near as the nearest.
  const far = Math.max(2000, 1.5 * Math.min(...[...nearest.values()].map((d) => d.distance ?? 0)));
  return [...nearest.values()].filter((d) => (d.distance ?? 0) <= far).sort((a, b) => a.time - b.time);
}

/** The examples that can be answered in this area: {title: [question]}. */
export function examplesFor(center, radius) {
  const town = distance(center, { lat: 60.17, lon: 24.94 }) < 200000 ? 'Tampere' : 'Helsinki';
  return Object.fromEntries(Object.entries(EXAMPLES).map(([title, list]) => [title, list.map((one) => [one].flat()).filter(([, source]) => !source || hasSource(source, center, radius)).map(([text]) => text.replace('{town}', town))]).filter(([, list]) => list.length));
}
/** The few worth showing at this time of the day and the week. local: as for openState(). */
export function questionsNow(center, radius, local) {
  const now = new Date(local);
  const [hour, weekday] = [now.getUTCHours(), now.getUTCDay()];
  const weather = hour < 11 ? 'Weather today' : hour < 17 ? 'Weather tonight' : 'Weather tomorrow';
  const events = [4, 5].includes(weekday) || (weekday === 6 && hour < 12) ? 'What’s on this weekend' : hour < 11 ? 'What’s on today' : hour < 20 ? 'What’s on tonight' : 'What’s on tomorrow';
  const holiday = inFinland(center) && comingHoliday(now);
  return [weather, holiday && `Food shop open on ${holiday}`, 'Next bus', hasSource('happenings', center, radius) ? events : 'Northern lights'].filter(Boolean);
}

const SHOWN = 3;
const SOURCES = { weather: ['forecast'], rain: ['forecast'], wind: ['forecast'], sun: [], price: ['prices'], aurora: ['kp'], alerts: [], events: ['happenings'], roads: ['roadcond'], snow: ['observations'], place: ['services'] };

/**
 * facts: what the panel can say, topic -> (day) -> {title, text, run}, or null when it knows nothing here. events takes the question and gives rows, eventDays whether what they need is here.
 * Gives answer(text) -> {rows: [{title, text, note, open, run, stay: the list stays open}], needs: sources to load, places: shown} or null.
 */
export function createAnswers(app, facts) {
  const local = () => Date.now() + app.localOffset();

  function rides(question) {
    const { list, reach, stations, rail } = app.sources[question.from].data;
    const fit = ridesFor(list, question);
    if (fit.length) return fit.slice(0, SHOWN).map((d) => facts.ride(d, callAt(d, question.to)));
    if (question.from === 'departures') return ask({ ...question, from: 'widerRides' });
    if (question.to) { // "bus station" is no destination, but a railway station is
      const station = question.to.length > 3 && stations?.find(({ name }) => goesTo(name, question.to));
      return station ? [{ title: `Train to ${station.name}`, text: 'No direct one soon from the nearest stations. Look for a way with a change', run: () => app.directionsTo(station) }] : null;
    }
    const what = `${question.mode || 'Ride'}${question.line ? ` ${question.line.toUpperCase()}` : ''}`;
    // A busy city fills the list in minutes, so it says how far ahead was looked.
    const minutes = Math.round((Math.max(0, ...list.map((d) => d.time)) - Date.now()) / 60000);
    return [{ title: what, text: `None ${minutes > 0 && minutes < 120 ? `in the next ${minutes} min` : 'soon'} ${rail ? 'from the nearest stations' : `within ${formatReach(reach)} of the centre`}`, run: () => app.jump('roads', 'departures') }];
  }

  /** place -> its hours at the time somebody asks about, as stateNow() gives them. */
  function stateFor({ day, part, weekend, holiday }, now) {
    const today = (new Date(now).getUTCDay() + 6) % 7;
    const hour = (now / 3600000) % 24;
    // Open until eleven is no help at night.
    const during = (ahead) => { const [from, to, least] = part === 'night' ? [23, 30, 3] : DAY_PARTS[part] || [0, 24, 0.01]; return [ahead ? from : Math.max(from, hour), to, least]; };
    if (weekend) {
      return (place) => {
        const both = (today === 6 ? [6] : [5, 6]).map((weekday) => stateOn(place, weekday, now, during(weekday - today)));
        return both[0] && { open: both.some((state) => state.open) || (both.some((state) => state.open === null) ? null : false), text: both.map((state) => state.text).join(', ') };
      };
    }
    if (day == null && !part) return (place) => stateNow(place, now);
    // "In the morning" is the next one there is.
    const ahead = day ?? (hour >= DAY_PARTS[part][1] ? 1 : 0);
    return (place) => stateOnDay(place, ahead, now, during(ahead), holiday);
  }

  /** there: {town, places, offset, reach, partial} when it is about another town. here: the places, when the whole list is not there yet. */
  function placesFor({ category, kind, open: asked, offer, ...when }, there = null, here = app.allPlaces(), reach = app.radius) {
    const now = there ? Date.now() + there.offset : local();
    const [center, radius] = there ? [there.town, there.reach] : [app.center, reach];
    const stateAt = stateFor(when, now);
    // Whoever names another time wants to know what is open then, also without the word.
    const later = when.day != null || when.part || when.weekend;
    const outside = isOutside(category);
    const open = (asked || later) && !outside;
    const all = within((there?.places || here).filter((place) => place.category === category && !place.warn && (!kind || place.kind === kind) && (!offer || (offer.only ? offer.only.test(`${place.kind || ''} ${place.name}`) : hasOffer(place, offer)))), center, radius)
      .map((place) => ({ place, state: stateAt(place) }));
    const sure = all.filter(({ state }) => state?.open);
    // None is: then the nearest say when they open. On a public holiday most hours are not known, and the nearest are what to ask.
    const usableThen = all.filter(({ state }) => state?.open !== false);
    const list = outside && (asked || later) ? (usableThen.length ? usableThen : all) : !open ? all : sure.length ? sure : all.filter(({ state }) => (later ? state?.open === null : state));
    const name = `${offer?.label || kind || PLACE_CATEGORIES[category].label}${there ? ` in ${there.town.name}` : ''}`;
    // The tab then has only what was asked for.
    const only = { sort: kind, filter: offer && !offer.only ? `has-${offer.names[0]}` : null };
    const inTab = (weekday) => (there ? app.goToServices(there.town, category, weekday, only) : weekday == null ? app.showServices(category, only) : app.showOpenOn(category, weekday, only));
    const tracks = offer?.section && { title: `Ski tracks${there ? ` in ${there.town.name}` : ''}`, text: there ? `Go to ${there.town.name} to see them` : 'On the map and in the Places tab', run: () => app.goToSection(there?.town, 'places', offer.section) };
    if (!list.length && tracks) return [tracks];
    // None in the area: then the nearest there are, for exactly what was asked.
    const canGoOn = !there && radius < FAR && !(category === 'charging' && app.officialCharging());
    const far = canGoOn && (!all.length || (open && !sure.length)) && app.kindHere(category, FAR);
    if (canGoOn && !all.length) {
      if (!far) return [{ title: name, text: `None known within ${radius / 1000} km`, note: far === null ? 'Looking further away…' : 'What is further away did not load', stay: far === null, run: () => (far === null ? null : inTab()) }];
      return placesFor({ category, kind, open: asked, offer, ...when }, null, far, FAR);
    }
    const apartOf = (entries) => {
      // Several toilets of one building are one answer.
      const first = new Set(apartPlaces(entries.map(({ place }) => place)).map(({ place }) => place));
      // "Tennis court 4", 5 and 6 are one answer as well.
      const site = ({ name }) => name && name.replace(/[\s\d/]+$/, '');
      return entries.filter(({ place }) => first.has(place)).filter(({ place }, i, all) => !/\d$/.test(place.name) || !all.slice(0, i).some((other) => site(other.place) === site(place) && distance(other.place, place) < 300));
    };
    const rowOf = ({ place, state }) => ({
      ...(there ? { title: `${offer ? offer.label : placeKind(place)} in ${there.town.name}`, text: [place.name, `${formatDistance(place.distance)} from the centre`].filter(Boolean).join(', ') }
        : { title: `${offer ? `${offer.label}, ` : place.name ? `${placeKind(place)}, ` : ''}${formatDistance(place.distance)} ${direction(app.center, place)}`, text: place.name || placeKind(place) }), note: state?.text || (open ? 'Hours not known' : null), open: state?.open, place, run: () => (there ? app.showBeyond(place, { center: there.town, town: there.town.name, offset: there.offset }) : app.showPlace(place)),
    });
    // There are some, but none is open: the nearest that is comes first, then those here with their hours, for an evening or a night those that close last.
    if (open && !sure.length && (canGoOn || !list.length)) {
      const none = (metres) => ({ title: name, text: `None known to be open ${later ? 'then' : 'now'} within ${metres / 1000} km${there ? ' of the centre' : ''}` });
      const open30 = far ? placesFor({ category, kind, open: asked, offer, ...when }, null, far, FAR).filter((row) => row.open) : [];
      const known = list.length ? [...list] : all.some(({ state }) => state) ? all.filter(({ state }) => state) : [...all];
      if (['evening', 'night'].includes(when.part)) known.sort((a, b) => (b.state?.until || 0) - (a.state?.until || 0));
      const rest = apartOf(known).slice(0, SHOWN - 1).map(rowOf);
      if (canGoOn && far === null) return [{ ...none(radius), note: 'Looking further away…', stay: true, run: () => {} }, ...rest];
      if (open30.length) return [...open30.slice(0, rest.length ? 1 : SHOWN), ...rest];
      const note = there?.partial ? 'Part of the list did not load' : canGoOn && far === false ? 'What is further away did not load' : null;
      return [...(list.length && !note ? [] : [{ ...none(far ? FAR : radius), note, run: () => inTab() }]), ...rest];
    }
    if (!list.length) return [{ title: name, text: `None known within ${radius / 1000} km${there ? ' of the centre' : ''}`, note: there?.partial ? 'Part of the list did not load' : null, run: () => inTab() }];
    const apart = apartOf(list);
    const shown = apart.slice(0, SHOWN);
    // When none of the nearest is known to be open, the nearest open one is what somebody can use now.
    const usable = shown.length > 0 && shown.some(({ state }) => state?.open === false) && !shown.some(({ state }) => state?.open) && apart.find(({ state }) => state?.open);
    const thatDay = () => inTab(when.day > 6 ? null : ((new Date(now).getUTCDay() + 6) % 7 + when.day) % 7);
    const untold = open && sure.length && when.day != null ? all.filter(({ state }) => state?.open === null) : [];
    // What is further away is not in the Places tab.
    const whole = !there && reach > app.radius ? null : untold.length ? [{ title: untold[0].state.text.replace(/:.*/, ''), text: `Hours not known for ${untold.length} more`, run: thatDay }]
      : apart.length > SHOWN && !(offer?.only && !there) && !(open && !there && (when.day == null || when.part)) && [{ title: name, text: there ? `More: go to ${there.town.name}` : `${when.day == null ? `All ${apart.length}` : 'More'} in the Places tab`, all: category, run: when.day != null && !when.part ? thatDay : () => inTab() }];
    return (usable ? [usable, ...shown.slice(0, SHOWN - 1)] : shown).map(rowOf).concat(whole || [], tracks || []);
  }

  /** For a place outside at another time: the weather then, and how long it is light. */
  function weatherFor({ topic, category, day, part, weekend }, town = null, data = app.sources.forecast.data) {
    if (topic !== 'place' || !isOutside(category) || BRIEF.includes(category) || !data || (day == null && !part && !weekend)) return [];
    const rows = facts.weatherOf({ topic: 'weather', day: day ?? null, part, weekend }, town, data);
    return town || day == null ? rows : rows.map((row) => ({ ...row, note: `Sun ${facts.sun(day).text.replace(/^It /, 'it ')}` }));
  }

  /** The weather, the places or the events of another town, without going there. */
  function elsewhere(question) {
    const { topic, where, category } = question;
    const { look, read, title } = {
      place: { look: (again) => app.placesIn(category, where, again), read: (town, data) => placesFor(question, { town, ...data }), title: question.offer?.label || question.kind || PLACE_CATEGORIES[category]?.label },
      events: { look: (again) => facts.eventsIn(question, again), read: (town, data) => facts.events(question, town, data), title: 'What’s on' },
    }[topic] || { look: (again) => app.weatherIn(where, again), read: (town, data) => facts.weatherOf(question, town, data), title: 'Weather' };
    const { town, data, state, slow } = look() || {};
    if (!town) return null;
    if (distance(app.center, town) < 3000) return ask({ ...question, where: null });
    const outside = topic === 'place' && isOutside(category) && (question.day != null || question.part || question.weekend) && app.weatherIn(where)?.data;
    return { needs: [], rows: data ? [...read(town, data), ...(outside ? weatherFor(question, town, outside) : [])] : [{ title: `${title} in ${town.name}`, text: state === 'error' ? 'This did not load. Try again' : slow ? 'Still looking: the server is slow' : 'Looking…', stay: true, run: () => { if (state === 'error') look(true); } }] };
  }

  function ask(question) {
    if (question.where) return elsewhere(question);
    let needs = question.from ? [question.from] : question.topic === 'place' && !isService(question.category) ? ['places'] : SOURCES[question.topic];
    if (!needs.every((key) => hasSource(key, app.center, app.radius))) return null;
    // The cities' own events and the user's Ticketmaster come along where there are any. The answer does without them when they fail.
    if (question.topic === 'events') needs = [...needs, ...[hasSource('events', app.center, app.radius) && 'events', app.ticketKey && 'tickets'].filter((key) => key && app.sources[key].state !== 'error')];
    if (question.topic === 'place' && isOutside(question.category) && (question.day != null || question.part || question.weekend) && app.sources.forecast.state !== 'error') needs = [...needs, 'forecast'];
    const waiting = needs.filter((key) => !app.sources[key].data);
    if (waiting.length || (question.topic === 'events' && !facts.eventDays(question))) {
      const failed = waiting.some((key) => app.sources[key].state === 'error');
      const first = !failed && waiting.includes('services') && !(question.category === 'charging' && app.officialCharging()) && app.kindHere(question.category);
      if (first?.length) return answer(needs, placesFor(question, null, first));
      return { needs, rows: [{ title: 'Answer', text: failed ? 'This did not load. Try again' : 'Looking…', stay: true, run: () => { if (failed) waiting.forEach((key) => app.load(key)); } }] };
    }
    const rows = question.topic === 'ride' ? rides(question) : question.topic === 'place' ? placesFor(question) : question.topic === 'events' ? facts.events(question) : HOURLY.includes(question.topic) ? facts.weatherOf(question) : [facts[question.topic](question.day)].filter(Boolean);
    if (rows && !Array.isArray(rows)) return rows; // asked further away
    return answer(needs, rows && [...rows, ...(rows.some((row) => row.place) ? weatherFor(question) : [])]);
  }

  function answer(needs, rows) { return rows?.length ? { needs, rows, places: rows.map((row) => row.place).filter(Boolean) } : null; }

  return (text) => {
    const now = new Date(local());
    const question = readQuestion(text, now.getUTCDay(), now);
    return question && ask({ ...question, from: question.topic !== 'ride' ? null : question.mode === 'Train' ? 'trainRides' : 'departures' });
  };
}
