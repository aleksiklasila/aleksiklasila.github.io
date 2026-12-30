// What bus companies announce in Finnish cities outside Helsinki: closed stops, detours, holiday timetables and
// disruptions. The city of Oulu's journey planner (oulunliikenne.fi) collects them from the Waltti cities, Tampere and
// Turku. The texts are in Finnish.
import { askOulu } from './oulu.js';
import { distance } from './util.js';

const QUERY = 'query($f:[String!]){alertsConnection(first:300,filters:[{include:[{feeds:$f}]}]){edges{node{id alertHeaderText alertDescriptionText alertUrl alertEffect alertSeverityLevel effectiveStartDate effectiveEndDate feed entities{__typename ... on Route{shortName} ... on Stop{name lat lon}}}}}}';
const REACH = 35000; // metres; how far the buses of a city go, about
/** Notices have no place of their own, so it is that of the city: feed -> [name, lat, lon, reach] */
const CITIES = {
  OULU: ['Oulu', 65.012, 25.468], Kajaani: ['Kajaani', 64.225, 27.73], Rovaniemi: ['Rovaniemi', 66.503, 25.727], Kuopio: ['Kuopio', 62.893, 27.678], Joensuu: ['Joensuu', 62.601, 29.763],
  LINKKI: ['Jyväskylä', 62.242, 25.747], Mikkeli: ['Mikkeli', 61.688, 27.272], Lappeenranta: ['Lappeenranta', 61.058, 28.188], Kouvola: ['Kouvola', 60.868, 26.704], Kotka: ['Kotka', 60.467, 26.946, 45000],
  Lahti: ['Lahti', 60.983, 25.655, 45000], Hameenlinna: ['Hämeenlinna', 60.996, 24.464], tampere: ['Tampere', 61.498, 23.761], Pori: ['Pori', 61.485, 21.797], FOLI: ['Turku', 60.452, 22.267], FUNI: ['Turku', 60.452, 22.267],
  Salo: ['Salo', 60.386, 23.129], Raasepori: ['Raseborg', 59.975, 23.437], Vaasa: ['Vaasa', 63.096, 21.616],
};
const EFFECTS = {
  NO_SERVICE: 'not in use', REDUCED_SERVICE: 'fewer departures', SIGNIFICANT_DELAYS: 'long delays', DETOUR: 'detour', ADDITIONAL_SERVICE: 'extra departures', MODIFIED_SERVICE: 'changed service', STOP_MOVED: 'stop moved',
};
const HINDERS = ['NO_SERVICE', 'REDUCED_SERVICE', 'SIGNIFICANT_DELAYS', 'DETOUR', 'STOP_MOVED'];
const SAME_STOP = 40; // metres, when the name is the same: the stop across the street has another
const SAME_SPOT = 6;
const FAR_OFF = 300 * 86400000; // an end this far ahead only means "until further notice"
const FRESH = 14 * 86400000;

export const feedsNear = (center, radius = 0) => Object.keys(CITIES).filter((feed) => distance(center, { lat: CITIES[feed][1], lon: CITIES[feed][2] }) < (CITIES[feed][3] || REACH) + Math.min(radius, 10000));
/** The cities that tell about any of these places. */
export const feedsAlong = (points) => [...new Set(points.flatMap((point) => feedsNear(point)))].sort();
export const cityOfFeed = (feed) => CITIES[feed]?.[0] || '';

/**
 * The most serious first, then the newest. weight: 2 a serious disruption, 1 something that changes a journey, 0 good
 * to know. -> [{id, city, title, text, url, effect, weight, lines, stops: [{name, lat, lon}], start, end or null}]
 */
export function normalizeBusNotices({ alertsConnection }, now = Date.now()) {
  const seen = new Set();
  return (alertsConnection?.edges || []).flatMap(({ node }) => {
    const title = (node.alertHeaderText || node.alertDescriptionText || '').trim();
    const [start, end] = [node.effectiveStartDate, node.effectiveEndDate].map((seconds) => (seconds ? seconds * 1000 : null));
    // Two notices can have the same title and be about different stops.
    const key = `${node.feed}|${title}|${node.alertDescriptionText}`;
    if (!title || seen.has(key) || (end && end < now)) return [];
    seen.add(key);
    const text = (node.alertDescriptionText || '').trim();
    const about = node.entities || [];
    return [{
      id: node.id, feed: node.feed, city: cityOfFeed(node.feed), title, text: text === title ? '' : text, url: node.alertUrl || '', effect: EFFECTS[node.alertEffect] || '',
      weight: node.alertSeverityLevel === 'SEVERE' ? 2 : HINDERS.includes(node.alertEffect) ? 1 : 0,
      lines: [...new Set(about.map(({ shortName }) => shortName).filter(Boolean))], stops: about.filter((one) => one.__typename === 'Stop' && Number.isFinite(one.lat)).map(({ name, lat, lon }) => ({ name, lat, lon })),
      start, end: end && end - now < FAR_OFF ? end : null,
    }];
  }).sort((a, b) => b.weight - a.weight || b.start - a.start);
}
/** Began lately or is about to: the others are what regulars know already. */
export const isFresh = (notice, now = Date.now()) => notice.weight === 2 || now - notice.start < FRESH;
const holds = ({ start }, now) => !(start > now);

const isSame = (a, b) => { const away = distance(a, b); return away < SAME_SPOT || (away < SAME_STOP && a.name === b.name); };
/** What is wrong with a stop now. */
export const noticesAtStop = (notices, stop, now = Date.now()) => (notices || []).filter((notice) => notice.weight > 0 && holds(notice, now) && notice.stops.some((one) => isSame(one, stop)));
/** Whether something changes a journey on this line now. */
export function lineChanged(notices, line, now = Date.now()) {
  return (notices || []).some((notice) => notice.weight > 0 && holds(notice, now) && notice.lines.includes(line));
}

/**
 * What is announced about one ride at the time it runs: {closed: [{end: 'from' or 'until', stop, notice}], notices}.
 * Lines have the same numbers in every city, so a notice only counts where its own buses go.
 */
export function noticesOfRide(all, leg) {
  const then = (all || []).filter((notice) => notice.weight > 0 && !(notice.start > leg.end) && !(notice.end && notice.end < leg.start));
  const ends = { from: leg.stops[0], until: leg.stops.at(-1) };
  const closed = Object.entries(ends).flatMap(([end, stop]) => then.filter((notice) => notice.stops.some((one) => isSame(one, stop))).slice(0, 1).map((notice) => ({ end, stop: stop.name, notice })));
  // One with stops is about those stops, not about everybody on the line. Trains are not the city's.
  const notices = leg.mode === 'Train' ? [] : then.filter((notice) => !notice.stops.length && notice.lines.includes(leg.line) && leg.stops.some((stop) => feedsNear(stop).includes(notice.feed)));
  return { closed, notices };
}
/** Whether a trip counts on a stop that is announced as closed. */
export const hasClosedStop = (trip) => trip.legs.some((leg) => leg.changes?.closed.length > 0);
export const closedStopText = ({ end, stop, notice }) => `${notice.effect === EFFECTS.STOP_MOVED ? 'Moved' : 'Closed'} stop where you get ${end === 'from' ? 'on' : 'off'}: ${stop}`;

/** {level, text} for an overview. */
export function busNoticesText(notices, now = Date.now()) {
  const fresh = notices.filter((notice) => isFresh(notice, now));
  const [first] = fresh;
  return first ? { level: first.weight, text: `${first.title}${fresh.length > 1 ? `, and ${fresh.length - 1} more` : ''}` } : { level: 0, quiet: true, text: 'Nothing new announced' };
}

/** Null where nobody tells: outside these cities, Helsinki included. */
export async function fetchBusNotices(center, radius, signal) {
  const feeds = feedsNear(center, radius);
  return feeds.length ? ask(feeds, signal) : null;
}
const ask = async (feeds, signal) => normalizeBusNotices(await askOulu(QUERY, { signal, variables: { f: feeds } }));

const KEPT = 5 * 60000;
let kept = null; // {key, time, answer}
/** The same for the way between some places, kept for a while, as one trip after the other is looked at. */
export function noticesAlong(points) {
  const feeds = feedsAlong(points);
  if (!feeds.length) return Promise.resolve(null);
  const key = feeds.join();
  if (kept?.key !== key || Date.now() - kept.time > KEPT) {
    const mine = kept = { key, time: Date.now(), answer: ask(feeds, AbortSignal.timeout(12000)) };
    mine.answer.catch(() => { if (kept === mine) kept = null; });
  }
  return kept.answer;
}
