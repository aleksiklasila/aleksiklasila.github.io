// Road accidents with injuries that the police know of, from Statistics Finland, and the places where they repeat.
import { boxesAlong, itemsOnRoute } from './route.js';
import { boxAround, STATISTICS } from './people.js';
import { distance, fetchJson, validPoint } from './util.js';

/** The newest year with final figures; a new one comes every year, see README.md. */
export const LAST_YEAR = 2024;
export const YEARS = [4, 3, 2, 1, 0].map((n) => LAST_YEAR - n);
/** Cities have thousands, so a wide area is only asked about this far out. */
export const ACCIDENT_REACH = 15000;
const SAME_PLACE = 60; // metres, about the size of a junction

const HARM = { 1: 'death', 3: 'serious', 2: 'injury' };
export const HARM_TEXT = { death: 'Somebody died', serious: 'Somebody was seriously injured', injury: 'Somebody was injured' };
const PARTIES = { lkmjk: ['pedestrian', 'pedestrians'], lkmpp: ['bicycle', 'bicycles'], lkmmo: ['moped', 'mopeds'], lkmmp: ['motorcycle', 'motorcycles'], lkmhapa: ['car or van', 'cars or vans'], lkmlaka: ['bus or lorry', 'buses or lorries'], lkmmuukulk: ['other vehicle', 'other vehicles'] };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** What can be picked from the list: whom it happened to, or how badly it ended. */
export const ACCIDENT_KINDS = {
  walk: { label: 'With pedestrians', is: (a) => a.walk }, bike: { label: 'With cyclists', is: (a) => a.bike },
  moped: { label: 'With mopeds or motorcycles', is: (a) => a.moped }, bad: { label: 'With deaths or serious injuries', is: (a) => a.harm !== 'injury' },
};
export const ofAccidents = (all, kind) => (ACCIDENT_KINDS[kind] ? all.filter(ACCIDENT_KINDS[kind].is) : all);

/** years: [{features}], oldest first */
export function normalizeAccidents(years, center, reach) {
  return years.flatMap(({ features }, i) => {
    if (!Array.isArray(features)) throw new Error('the answer was not understood');
    return features.flatMap(({ id, geometry, properties: p }) => {
      const [lon, lat] = geometry?.coordinates || [];
      const away = validPoint(lat, lon) ? distance(center, { lat, lon }) : Infinity;
      if (away > reach || !HARM[p.vakav]) return [];
      const hour = /^(\d\d)\./.exec(p.kello || '');
      return [{
        id: `acc-${id || `${i}-${p.id}`}`, lat, lon, distance: away, harm: HARM[p.vakav], year: Number(p.vvonn), month: p.kkonn || 0, hour: hour ? Number(hour[1]) : null,
        when: [MONTHS[p.kkonn - 1], p.vvonn].filter(Boolean).join(' '), walk: p.lkmjk > 0, bike: p.lkmpp > 0, moped: p.lkmmo > 0 || p.lkmmp > 0,
        who: Object.entries(PARTIES).filter(([key]) => p[key] > 0).map(([key, [one, many]]) => (p[key] === 1 ? one : `${p[key]} ${many}`)).join(', '),
      }];
    });
  }).sort((a, b) => a.distance - b.distance);
}

/** Places where at least `least` happened, the worst first: {lat, lon, distance, at, count, bad, walk, bike, list} */
export function repeatedPlaces(accidents, least = 3) {
  const cell = (n) => Math.floor(n / 0.0015);
  const squares = Map.groupBy(accidents, (a) => `${cell(a.lat)},${cell(a.lon / 2)}`);
  const near = (a) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((j) => squares.get(`${cell(a.lat) + i},${cell(a.lon / 2) + j}`) || [])).filter((b) => distance(a, b) <= SAME_PLACE);
  const used = new Set();
  return accidents.map((a) => ({ a, all: near(a) })).filter(({ all }) => all.length >= least).sort((x, y) => y.all.length - x.all.length).flatMap(({ a, all }) => {
    const left = all.filter((b) => !used.has(b.id));
    if (left.length < least) return [];
    left.forEach((b) => used.add(b.id));
    const count = (test) => left.filter(test).length;
    return [{ lat: a.lat, lon: a.lon, distance: a.distance, ...(a.at !== undefined && { at: a.at }), count: left.length, bad: count((b) => b.harm !== 'injury'), walk: count((b) => b.walk), bike: count((b) => b.bike), list: left.sort((b, c) => c.year - b.year || c.month - b.month) }];
  }).sort((x, y) => y.count + y.bad * 2 - x.count - x.bad * 2 || x.distance - y.distance);
}

/** where: what of the map to ask for, as the server wants it */
async function askYears(where, signal) {
  const missing = [];
  let problem;
  const years = await Promise.all(YEARS.map((year) => fetchJson(`${STATISTICS}tieliikenne:tieliikenne_${year}&${where}`, { signal, timeout: 30000 }).catch((error) => {
    if (signal?.aborted) throw error;
    missing.push(year);
    problem = error;
    return { features: [] };
  })));
  if (missing.length === YEARS.length) throw problem;
  return { years, missing: missing.sort() };
}

/** {accidents, reach, missing: [years that did not load]} */
export async function fetchAccidents(center, radius, signal) {
  const reach = Math.min(radius, ACCIDENT_REACH);
  const { years, missing } = await askYears(`bbox=${boxAround(center, reach)}`, signal);
  return { accidents: normalizeAccidents(years, center, reach), reach, missing };
}

/** How far from the route still counts as on it: the police mark the road, and the path may run beside it. */
export const ON_ROUTE = 30;
export const accidentsOnRoute = (points, accidents, reach = ON_ROUTE) => itemsOnRoute(points, accidents, reach);

/** {accidents, missing} on a route */
export async function fetchRouteAccidents(points, signal) {
  const boxes = boxesAlong(points, 2 * ON_ROUTE).map((box) => `BBOX(geom,${[box.west, box.south, box.east, box.north].map((n) => n.toFixed(4)).join()},'EPSG:4326')`);
  const { years, missing } = await askYears(`CQL_FILTER=${encodeURIComponent(boxes.join(' OR '))}`, signal);
  return { accidents: accidentsOnRoute(points, normalizeAccidents(years, points[0], Infinity)), missing };
}

/** What to look at first on a way of that kind, or '' for all. */
export const ownKind = (mode) => ({ foot: 'walk', bike: 'bike' })[mode] || '';
const count = (list) => `${list.length} ${list.length === 1 ? 'accident' : 'accidents'}`;
/** 'Nobody died or was seriously injured.' */
export function harmText(list) {
  const [deaths, serious] = ['death', 'serious'].map((harm) => list.filter((a) => a.harm === harm).length);
  if (!deaths && !serious) return 'Nobody died or was seriously injured.';
  const died = deaths ? `Somebody died in ${list.length === 1 ? 'it' : `${deaths} of them`}` : 'Nobody died';
  return `${died}, and ${serious ? `somebody was seriously injured in ${deaths ? serious : list.length === 1 ? 'it' : `${serious} of them`}` : 'nobody was seriously injured'}.`;
}
/** For the heading: '3 with cyclists, 12 in all' */
export function routeRiskText(list, mode) {
  const own = ofAccidents(list, ownKind(mode));
  if (!list.length) return 'no accidents known';
  return own.length && own.length < list.length ? `${own.length} ${ACCIDENT_KINDS[ownKind(mode)].label.toLowerCase()}, ${list.length} in all` : count(list);
}
