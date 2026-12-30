// What is on: festivals, races, markets, concerts, city events and the user's own calendars, as one list by day.
import { calendarDayKey, distance, inFinland, safeUrl, validPoint } from './util.js';

export const KINDS = {
  festival: { label: 'Festivals', one: 'Festival', badge: 'F' }, music: { label: 'Music', one: 'Music', badge: 'Mu' }, stage: { label: 'Theatre and arts', one: 'Theatre and arts', badge: 'A' },
  sport: { label: 'Sports', one: 'Sports', badge: 'S' }, motor: { label: 'Motorsport', one: 'Motorsport', badge: 'R' }, market: { label: 'Markets', one: 'Market', badge: 'M' },
  kids: { label: 'For children', one: 'For children', badge: 'K' }, city: { label: 'City events', one: 'City event', badge: 'E' }, other: { label: 'Other', one: 'Event', badge: 'E' }, own: { label: 'My calendars', one: 'From my calendar', badge: 'C' },
};
/** key: [label, metres]. The size of the area itself is filled in by whoever asks. */
export const REACHES = { area: ['In this area', null], near: ['50 km', 50000], far: ['100 km', 100000], all: ['All', Infinity] };
/** What goes on longer than this is on almost any day, so it does not count as something of one day. */
const LONG_DAYS = 14;
const DAY = 86400000;
const HOUR = 3600000;
const MOST_OWN = 500;

const clean = (value, most = 160) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, most);
const midnight = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
export const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return calendarDayKey(new Date(y, m - 1, d + n)); };
const isKey = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && calendarDayKey(midnight(value)) === value;

/** From whole days, both included. */
const byDays = (first, last) => ({ first, last: last && last > first ? last : first, start: midnight(first), end: midnight(addDays(last && last > first ? last : first, 1)), allDay: true });
/** From times. What ends in the small hours belongs to the day before. */
function byTimes(start, end) {
  const first = calendarDayKey(start);
  const until = end > start ? end : null;
  const last = until ? calendarDayKey(Math.max(start, until - 5 * HOUR)) : first;
  return { first, last: last > first ? last : first, start, end: until, allDay: false };
}
export const isLong = ({ first, last }) => (midnight(last) - midnight(first)) / DAY >= LONG_DAYS;
export const isOver = (item, now = Date.now()) => (item.end ?? item.start + 3 * HOUR) <= now;

/** The copy in data/happenings.json -> items */
export const readHappenings = ({ updated, events }) => ({ updated, items: events.flatMap((e) => (isKey(e.start) && validPoint(e.lat, e.lon) ? [{
  id: `list/${e.start}/${e.name}`, name: e.name, kind: KINDS[e.kind] ? e.kind : 'other', lat: e.lat, lon: e.lon, place: e.town || '', about: e.about || '', url: safeUrl(e.url), cancelled: Boolean(e.cancelled), rough: Boolean(e.rough), ...byDays(e.start, e.end),
}] : [])) });

const MARKET = /markkina|kirppis|kirpputori|joulutori|\bmarkets?\b|flea/i;
/** What the cities tag their events with (Finnish ontology, YSO). Fine arts and well-being are on nearly everything, so they are left out. */
const TAGS = {
  kids: 'p13050 p4354 p20513 p15937 p16485 p6915 p316 p8105', grown: 'p5590', old: 'p2433', concert: 'p11185', shown: 'p5121 p6889 p16866 p2625 p401 p7637 p1278 p22193 p1235', music: 'p1808', sport: 'p965 p917 p916 p1930 p12697',
};
const TAGGED_ALL = 7; // with this many, the tags say what may come up and not what it is
/** topics, audience: ids such as 'yso:p1808' */
export function cityKind(name, [topics = [], audience = []] = []) {
  const has = (key, words) => TAGS[key].split(' ').some((id) => words.includes(`yso:${id}`));
  const all = [...topics, ...audience];
  if (MARKET.test(name)) return 'market';
  if (has('concert', topics)) return 'music';
  if (has('kids', all) && !has('grown', all) && !has('old', all) && !topics.includes('yso:p5121')) return 'kids';
  // Weekly groups for older people are many, and not what somebody means by music or sports.
  if (topics.length >= TAGGED_ALL || (has('old', all) && !has('grown', all))) return 'city';
  return has('shown', topics) ? 'stage' : has('music', topics) ? 'music' : has('sport', topics) ? 'sport' : 'city';
}
/** From the cities' shared list, as js/media.js reads it. */
export const fromCity = (e) => ({ id: `city/${e.id}`, name: e.name, kind: cityKind(e.name, e.about), lat: e.lat, lon: e.lon, place: e.place, about: e.free ? 'Free entry' : '', url: e.url, cancelled: false, rough: false, ...byTimes(e.start, e.end) });

// --- Ticketmaster, with the user's own key ----------------------------------------------------------

/** The square that a point is in, as letters. */
export function geohash(lat, lon, length = 7) {
  const ranges = [[-180, 180], [-90, 90]];
  let bits = '';
  for (let i = 0; bits.length < length * 5; i++) {
    const range = ranges[i % 2];
    const middle = (range[0] + range[1]) / 2;
    const above = (i % 2 ? lat : lon) >= middle;
    bits += above ? 1 : 0;
    range[above ? 0 : 1] = middle;
  }
  return bits.match(/.{5}/g).map((five) => '0123456789bcdefghjkmnpqrstuvwxyz'[parseInt(five, 2)]).join('');
}
const SEGMENTS = { music: 'music', sports: 'sport', 'arts & theatre': 'stage' };
export function ticketUrl(key, center, metres, from, to) {
  const utc = (ms) => `${new Date(ms).toISOString().slice(0, 19)}Z`;
  const query = new URLSearchParams({ apikey: key, startDateTime: utc(from), endDateTime: utc(to), size: 200, sort: 'date,asc', locale: '*' });
  if (metres === Infinity && inFinland(center)) query.set('countryCode', 'FI');
  else for (const [name, value] of Object.entries({ geoPoint: geohash(center.lat, center.lon), radius: Math.max(1, Math.round((metres === Infinity ? 500000 : metres) / 1000)), unit: 'km' })) query.set(name, value);
  return `https://app.ticketmaster.com/discovery/v2/events.json?${query}`;
}
export function normalizeTickets({ _embedded, page }) {
  const items = (_embedded?.events || []).flatMap((e) => {
    const { localDate, dateTime, dateTBD, dateTBA, noSpecificTime, timeTBA } = e.dates?.start || {};
    const venue = e._embedded?.venues?.[0];
    const [lat, lon] = [parseFloat(venue?.location?.latitude), parseFloat(venue?.location?.longitude)];
    const start = Date.parse(dateTime);
    if (!e.name || dateTBD || dateTBA || !validPoint(lat, lon) || !(Number.isFinite(start) || isKey(localDate))) return [];
    const status = e.dates.status?.code;
    if (status === 'postponed') return [];
    const when = Number.isFinite(start) && !timeTBA && !noSpecificTime ? byTimes(start, Date.parse(e.dates.end?.dateTime)) : byDays(isKey(localDate) ? localDate : calendarDayKey(start));
    return [{ id: `ticket/${clean(e.id)}`, name: clean(e.name), kind: SEGMENTS[e.classifications?.[0]?.segment?.name?.toLowerCase()] || 'other', lat, lon, place: [venue.name, venue.city?.name].map((word) => clean(word, 80)).filter(Boolean).join(', '), about: 'Tickets from Ticketmaster', url: safeUrl(e.url), cancelled: ['cancelled', 'canceled'].includes(status), rough: false, ...when }];
  });
  return { items, total: page?.totalElements ?? items.length };
}

// --- Calendar files (.ics) ------------------------------------------------------------------------

const unescape = (text) => text.replace(/\\([nN,;\\])/g, (_, char) => (char.toLowerCase() === 'n' ? ' ' : char));
/** Times with a zone of their own are taken as this device's time, which holds for calendars from the same country. */
function readDate(value) {
  const [, y, m, d, hh, mm, ss, z] = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z?))?$/) || [];
  if (!y) return null;
  if (hh === undefined) return { day: `${y}-${m}-${d}` };
  const parts = [Number(y), m - 1, Number(d), Number(hh), Number(mm), Number(ss)];
  return { time: z ? Date.UTC(...parts) : new Date(...parts).getTime() };
}
/** -> {items, repeating: how many repeat, of which only the first time is known} */
export function readCalendarFile(text, now = Date.now()) {
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const items = [];
  let event = null;
  let repeating = 0;
  let nested = 0;
  for (const line of lines) {
    const [, name, value] = line.match(/^([A-Za-z-]+)(?:;(?:[^:"]|"[^"]*")*)?:(.*)$/) || [];
    if (!name) continue;
    const key = name.toUpperCase();
    if (key === 'BEGIN' && value === 'VEVENT') { event = {}; nested = 0; } else if (event && key === 'BEGIN') nested++;
    else if (event && key === 'END' && value !== 'VEVENT') nested--;
    else if (event && key === 'END') {
      const [start, end] = [readDate(event.DTSTART || ''), readDate(event.DTEND || '')];
      if (start && event.SUMMARY && items.length < MOST_OWN) {
        const when = start.day ? isKey(start.day) && byDays(start.day, end?.day && isKey(end.day) ? addDays(end.day, -1) : null) : byTimes(start.time, end?.time);
        const [lat, lon] = (event.GEO || '').split(';').map(parseFloat);
        const item = when && { id: `own/${clean(event.UID || event.SUMMARY, 80)}/${when.first}`, name: clean(unescape(event.SUMMARY)), kind: 'own', ...(validPoint(lat, lon) && { lat, lon }), place: clean(unescape(event.LOCATION || '')), about: '', url: safeUrl(event.URL), cancelled: event.STATUS === 'CANCELLED', rough: false, ...when };
        if (item && event.RRULE) repeating++;
        if (item && !isOver(item, now)) items.push(item);
      }
      event = null;
    } else if (event && !nested) event[key] ??= value;
  }
  if (!text.includes('BEGIN:VCALENDAR')) throw new Error('this is not a calendar file (.ics)');
  return { items, repeating };
}

// --- Choosing -------------------------------------------------------------------------------------

/** The same concert can be in two lists: the one in the first list stays. */
function once(items) {
  const seen = new Map();
  return items.filter((item) => {
    const key = `${item.name.toLowerCase().replace(/[^\p{L}\d]/gu, '').slice(0, 12)}@${item.first}@${item.lat?.toFixed(1)}`;
    const from = item.id.split('/')[0];
    if (!seen.has(key)) seen.set(key, from);
    return seen.get(key) === from;
  });
}
/** Those that are not over, near enough, by day and within a day the ones worth a trip first. What has long been on comes last.
 * Own ones without a place on the map are always near enough. */
export function comingNear(items, center, metres, now = Date.now()) {
  const today = midnight(calendarDayKey(now));
  const dayOf = (item) => (item.start >= today ? midnight(item.first) : isLong(item) ? Infinity : today);
  const isSmall = ({ kind }) => ['city', 'kids'].includes(kind);
  return once(items).filter((item) => !isOver(item, now)).map((item) => ({ ...item, distance: item.lat === undefined ? null : distance(center, item) }))
    .filter((item) => item.distance === null || item.distance <= metres)
    .sort((a, b) => dayOf(a) - dayOf(b) || isSmall(a) - isSmall(b) || a.start - b.start || (a.distance ?? 0) - (b.distance ?? 0));
}
/** The coming Saturday and Sunday, or what is left of them. */
export function weekendFrom(today) {
  const weekday = new Date(midnight(today)).getDay();
  return weekday === 0 ? { day: today, until: today } : { day: addDays(today, 6 - weekday), until: addDays(today, 7 - weekday) };
}
const EVENING = 18;
/** Does it still go on after six in the evening? What lasts whole days may. */
export const isEvening = ({ allDay, start, end, last }) => allDay || (end ?? start + 2 * HOUR) > midnight(last) + EVENING * HOUR;
/** Those on a day, or on any of the days up to the last one. */
export const onDay = (items, day, until = day) => items.filter(({ first, last }) => first <= (until || day) && last >= day).sort((a, b) => isLong(a) - isLong(b) || b.allDay - a.allDay || a.start - b.start);
/** Those of the days, the time of day and the kind that somebody chose. */
export const chosenOnes = (items, { day, until, evening, kind }) => {
  const ofKind = kind ? items.filter((item) => item.kind === kind) : items;
  return day ? onDay(ofKind, day, until || day).filter((item) => !evening || isEvening(item)) : ofKind;
};
/** -> Map of day -> how many, without the long ones and the cancelled */
export function countByDay(items) {
  const counts = new Map();
  for (const item of items) if (!isLong(item) && !item.cancelled) for (let day = item.first; day <= item.last; day = addDays(day, 1)) counts.set(day, (counts.get(day) || 0) + 1);
  return counts;
}
/** 'YYYY-MM' -> weeks of seven days from Monday, with the days of the months around it that fill them.
 * This month begins from this week and goes on for five, so that the end of a month shows what is ahead. */
export function monthWeeks(month, today = calendarDayKey(Date.now())) {
  const first = `${month}-01`;
  const lead = (new Date(midnight(first)).getDay() + 6) % 7;
  const weeks = [];
  for (let day = addDays(first, -lead); day.slice(0, 7) <= month; day = addDays(day, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(day, i)));
  if (month !== today.slice(0, 7)) return weeks;
  const left = weeks.filter((week) => week[6] >= today);
  while (left.length < 5) left.push(left.at(-1).map((day) => addDays(day, 7)));
  return left;
}
export const addMonths = (month, n) => { const [y, m] = month.split('-').map(Number); return calendarDayKey(new Date(y, m - 1 + n, 1)).slice(0, 7); };
export const monthStart = (month) => midnight(`${month}-01`);
export const dayStart = midnight;

/** The cities' own calendars, which other pages may not read. */
const CITIES = [
  { name: 'Oulu', lat: 65.012, lon: 25.468, url: 'https://tapahtumat.munoulu.fi/fi-FI' }, { name: 'Tampere region', lat: 61.498, lon: 23.76, url: 'https://tapahtumat.tampere.fi/' },
  { name: 'Helsinki', lat: 60.17, lon: 24.94, url: 'https://tapahtumat.hel.fi/' }, { name: 'Kerava', lat: 60.403, lon: 25.1, url: 'https://tapahtumat.kerava.fi/' },
];
export const cityCalendars = (center) => CITIES.map((city) => ({ ...city, distance: distance(center, city) })).filter((city) => city.distance < 60000).sort((a, b) => a.distance - b.distance);
